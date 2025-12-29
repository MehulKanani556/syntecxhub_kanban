let taskIdCounter = 0;
let tasks = {};
let draggedElement = null;
let draggedTaskId = null;
let draggedFromColumn = null;

// Initialize the board
function init() {
    loadTasks();
    setupDragAndDrop();
    setupModal();
}

// Load tasks from localStorage
function loadTasks() {
    const savedTasks = localStorage.getItem('kanbanTasks');
    const savedCounter = localStorage.getItem('kanbanTaskCounter');
    
    if (savedTasks) {
        tasks = JSON.parse(savedTasks);
    }
    
    if (savedCounter) {
        taskIdCounter = parseInt(savedCounter);
    }
    
    renderTasks();
}

// Save tasks to localStorage
function saveTasks() {
    // Save order information for each column
    const columns = ['todo', 'doing', 'done'];
    columns.forEach(column => {
        const container = document.getElementById(`${column}-tasks`);
        const taskCards = container.querySelectorAll('.task-card');
        const order = Array.from(taskCards).map(card => parseInt(card.dataset.taskId));
        
        // Update order in tasks object
        order.forEach((taskId, index) => {
            if (tasks[taskId]) {
                tasks[taskId].order = index;
            }
        });
    });
    
    localStorage.setItem('kanbanTasks', JSON.stringify(tasks));
    localStorage.setItem('kanbanTaskCounter', taskIdCounter.toString());
}

// Render all tasks
function renderTasks() {
    const columns = ['todo', 'doing', 'done'];
    
    columns.forEach(column => {
        const container = document.getElementById(`${column}-tasks`);
        container.innerHTML = '';
        
        // Get tasks for this column and sort by order
        const columnTasks = Object.values(tasks)
            .filter(task => task.column === column)
            .sort((a, b) => {
                const orderA = a.order !== undefined ? a.order : 999;
                const orderB = b.order !== undefined ? b.order : 999;
                return orderA - orderB;
            });
        
        if (columnTasks.length === 0) {
            container.innerHTML = '<div class="empty-state">No tasks yet. Click "Add Task" to get started!</div>';
        } else {
            columnTasks.forEach(task => {
                container.appendChild(createTaskCard(task));
            });
        }
    });
}

// Create a task card element
function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.draggable = true;
    card.dataset.taskId = task.id;
    
    card.innerHTML = `
        <div class="task-content">
            <strong>${escapeHtml(task.title)}</strong>
            ${task.description ? `<p style="margin-top: 8px; color: #666; font-size: 0.9em;">${escapeHtml(task.description)}</p>` : ''}
        </div>
        <div class="task-actions">
            <button class="delete-btn" onclick="deleteTask(${task.id})">Delete</button>
        </div>
    `;
    
    // Add drag event listeners
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);
    
    return card;
}

// Setup drag and drop functionality
function setupDragAndDrop() {
    const columns = document.querySelectorAll('.column');
    
    columns.forEach(column => {
        const tasksContainer = column.querySelector('.tasks-container');
        
        tasksContainer.addEventListener('dragover', handleDragOver);
        tasksContainer.addEventListener('drop', handleDrop);
        tasksContainer.addEventListener('dragenter', handleDragEnter);
        tasksContainer.addEventListener('dragleave', handleDragLeave);
    });
}

function handleDragStart(e) {
    draggedElement = this;
    draggedTaskId = parseInt(this.dataset.taskId);
    draggedFromColumn = this.closest('.column').dataset.column;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.innerHTML);
    
    // Hide the original element during drag
    setTimeout(() => {
        this.style.display = 'none';
    }, 0);
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    this.style.display = '';
    const dropZones = document.querySelectorAll('.drag-over');
    dropZones.forEach(zone => zone.classList.remove('drag-over'));
    draggedElement = null;
    draggedTaskId = null;
    draggedFromColumn = null;
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    
    // Find the task card we're hovering over to show visual feedback
    const afterElement = getDragAfterElement(this, e.clientY);
    const taskCards = this.querySelectorAll('.task-card:not(.dragging)');
    
    // Remove drag-over class from all cards
    taskCards.forEach(card => card.classList.remove('drag-over'));
    
    // Add drag-over class to the card after which we'll insert
    if (afterElement) {
        afterElement.classList.add('drag-over');
    }
    
    return false;
}

function handleDragEnter(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    this.classList.add('drag-over');
}

function handleDragLeave(e) {
    // Only remove drag-over if we're leaving the container itself
    if (!this.contains(e.relatedTarget)) {
        this.classList.remove('drag-over');
    }
}

function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }
    
    e.preventDefault();
    this.classList.remove('drag-over');
    
    // Remove drag-over from all task cards
    const allCards = document.querySelectorAll('.task-card');
    allCards.forEach(card => card.classList.remove('drag-over'));
    
    if (draggedElement && draggedTaskId !== null) {
        const targetColumn = this.closest('.column').dataset.column;
        const targetContainer = this;
        
        // Find the position where the task should be inserted
        const afterElement = getDragAfterElement(targetContainer, e.clientY);
        
        // Get all tasks currently in the target column (excluding the dragged one)
        const currentTasks = Object.values(tasks)
            .filter(task => task.column === targetColumn && task.id !== draggedTaskId)
            .sort((a, b) => {
                const orderA = a.order !== undefined ? a.order : 999;
                const orderB = b.order !== undefined ? b.order : 999;
                return orderA - orderB;
            });
        
        // Determine insert position
        let insertIndex;
        if (afterElement) {
            const afterTaskId = parseInt(afterElement.dataset.taskId);
            insertIndex = currentTasks.findIndex(task => task.id === afterTaskId);
            if (insertIndex === -1) insertIndex = currentTasks.length;
        } else {
            insertIndex = currentTasks.length;
        }
        
        // Update task column
        if (tasks[draggedTaskId]) {
            tasks[draggedTaskId].column = targetColumn;
        }
        
        // Update order for all tasks in the target column
        currentTasks.forEach((task, index) => {
            if (index < insertIndex) {
                tasks[task.id].order = index;
            } else {
                tasks[task.id].order = index + 1;
            }
        });
        
        // Set order for the dragged task
        tasks[draggedTaskId].order = insertIndex;
        
        saveTasks();
        renderTasks();
    }
    
    return false;
}

// Get the element after which we should insert the dragged element
function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];
    
    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

// Modal functions
function setupModal() {
    const form = document.getElementById('taskForm');
    form.addEventListener('submit', handleAddTask);
}

function openAddTaskModal(column) {
    document.getElementById('taskModal').classList.add('active');
    document.getElementById('taskColumn').value = column;
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDescription').value = '';
    document.getElementById('taskTitle').focus();
}

function closeAddTaskModal() {
    document.getElementById('taskModal').classList.remove('active');
}

function handleAddTask(e) {
    e.preventDefault();
    
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const column = document.getElementById('taskColumn').value;
    
    if (!title) {
        alert('Please enter a task title');
        return;
    }
    
    // Get the current number of tasks in the column to set order
    const columnTasks = Object.values(tasks).filter(task => task.column === column);
    const order = columnTasks.length;
    
    const task = {
        id: taskIdCounter++,
        title: title,
        description: description,
        column: column,
        order: order
    };
    
    tasks[task.id] = task;
    saveTasks();
    renderTasks();
    closeAddTaskModal();
}

// Delete task
function deleteTask(taskId) {
    if (confirm('Are you sure you want to delete this task?')) {
        delete tasks[taskId];
        saveTasks();
        renderTasks();
    }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Close modal when clicking outside
document.addEventListener('DOMContentLoaded', function() {
    const modal = document.getElementById('taskModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeAddTaskModal();
            }
        });
    }
    
    // Initialize on page load
    init();
});

